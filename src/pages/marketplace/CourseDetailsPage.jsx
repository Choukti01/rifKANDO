import React, { useState, useEffect } from 'react';
import DiscoveryLink from '../../components/common/DiscoveryLink';
import ListingSeo from '../../components/seo/ListingSeo';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { StarIcon, UserGroupIcon, ClockIcon, AcademicCapIcon, CheckBadgeIcon, PlayIcon } from '@heroicons/react/24/outline';
import api, { getCourse } from '../../services/api';
import useGrowthVisit from '../../hooks/useGrowthVisit';
import useAuth from '../../hooks/useAuth';
import toast from 'react-hot-toast';
import MediaGallery from '../../components/MediaGallery';
import MarketplaceImage from '../../components/common/MarketplaceImage';
import { getImageUrl } from '../../utils/imageUtils';
import { courseYouTubeEmbedUrl } from '../../utils/courseYouTube';
import LessonMaterials from '../../components/courses/LessonMaterials';
import { useTranslation } from 'react-i18next';

const safeLessonLink = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch { return null; }
};

const CourseDetailsPage = () => {
  const { t, i18n } = useTranslation();
  const selectedLanguage = i18n?.resolvedLanguage || i18n?.language || 'en';
  const locale = selectedLanguage.startsWith('ar') ? 'ar-MA' : selectedLanguage.startsWith('fr') ? 'fr-MA' : 'en-MA';
  const { id } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null);
  useGrowthVisit('course', id, course?.id);
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);
  const [payment, setPayment] = useState(null);
  const [transferReference, setTransferReference] = useState('');
  const [activeLesson, setActiveLesson] = useState(null);
  const [showGallery, setShowGallery] = useState(false);
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    let isCurrent = true;

    const loadCourse = async () => {
      try {
        const response = await getCourse(id);
        if (isCurrent) setCourse(response.data.course);
      } catch (error) {
        if (isCurrent) {
          console.error('Error fetching course:', error);
          toast.error(t('courseMarketplace.details.loadError'));
        }
      } finally {
        if (isCurrent) setLoading(false);
      }
    };

    void loadCourse();

    return () => {
      isCurrent = false;
    };
  }, [id, t]);

  const handleEnroll = async () => {
    if (!isAuthenticated) {
      toast.error(t('courseMarketplace.details.loginRequired'));
      navigate('/login');
      return;
    }
    setEnrolling(true);
    try {
      const response = await api.post(`/courses/${id}/payment-instructions`);
      if (response.data.success) {
        setPayment(response.data);
      }
    } catch (error) {
      toast.error(error.response?.data?.error || t('courseMarketplace.details.enrollError'));
    } finally {
      setEnrolling(false);
    }
  };

  const submitTransfer = async (event) => {
    event.preventDefault();
    setEnrolling(true);
    try {
      await api.post(`/courses/${id}/payment-submission`, { transferReference });
      toast.success(t('courseMarketplace.details.transferSubmitted'));
      setPayment((current) => ({ ...current, payment: { ...current.payment, status: 'submitted' } }));
    } catch (error) {
      toast.error(error.response?.data?.error || t('courseMarketplace.details.transferError'));
    } finally { setEnrolling(false); }
  };

  if (loading) return <div className="container text-center py-16"><div className="spinner"></div><p>{t('courseMarketplace.details.loading')}</p></div>;
  if (!course) return <div className="container text-center py-16"><p>{t('courseMarketplace.details.notFound')}</p><Link to="/courses" className="btn btn-primary">{t('courseMarketplace.details.back')}</Link></div>;

  let whatYouLearn;
  try {
    whatYouLearn = course.what_you_learn ? JSON.parse(course.what_you_learn) : [];
  } catch {
    whatYouLearn = [];
  }
  if (!Array.isArray(whatYouLearn)) whatYouLearn = [];
  const primaryMedia = course.media?.find(m => m.is_primary) || course.media?.[0];

  return (
    <div className="course-details">
      <ListingSeo kind="course" item={course} id={id}/>
      <div className="container">
        <div className="course-grid">
          <div className="course-main">
            <h1>{course.title}</h1>
            <DiscoveryLink item={course} section="courses" />
            <div className="course-meta">
              <div className="course-rating"><StarIcon className="star-icon" /><span>{course.rating || 0}</span><span className="review-count">({t('courseMarketplace.details.reviews', { count: course.reviews_count || 0 })})</span></div>
              <div className="course-students"><UserGroupIcon className="meta-icon" /><span>{t('courseMarketplace.details.students', { count: course.students_count || 0 })}</span></div>
              <div className="course-duration"><ClockIcon className="meta-icon" /><span>{t('courseMarketplace.details.hours', { count: course.duration || 0 })}</span></div>
            </div>

            {/* Instructor info with clickable name */}
            <div className="instructor-info">
              <div className="instructor-avatar">{course.instructor_name?.charAt(0) || 'I'}</div>
              <div>
                <h3>
                  <Link to={`/profile/${course.instructor_id}`} className="instructor-link">
                    {course.instructor_name}
                  </Link>
                </h3>
                <p>{t('courseMarketplace.details.instructor')}</p>
              </div>
            </div>

            <div className="what-you-learn">
              <h3>{t('courseMarketplace.details.whatYouLearn')}</h3>
              <div className="learn-list">
                {whatYouLearn.map((item, index) => (
                  <div key={index} className="learn-item"><CheckBadgeIcon className="check-icon" /><span>{item}</span></div>
                ))}
              </div>
            </div>

            {/* Course Curriculum with Video Support */}
            <div className="curriculum">
              <h3>{t('courseMarketplace.details.curriculum')}</h3>
              {course.lessons && course.lessons.length > 0 ? (
                course.lessons.map((lesson, index) => (
                  <div key={lesson.id} className="curriculum-section">
                    <button
                      onClick={() => setActiveLesson(activeLesson === index ? null : index)}
                      className="section-header"
                    >
                      <span>{lesson.title}</span>
                      <span>{t('courseMarketplace.details.minutes', { count: lesson.duration || 0 })}</span>
                    </button>
                    {activeLesson === index && (
                      <div className="section-content">
                        <p>{lesson.description || t('courseMarketplace.details.noDescription')}</p>
                        {(course.isEnrolled || lesson.is_preview === true || lesson.is_preview === 1) &&
                          <LessonMaterials key={lesson.id} courseId={course.id} lesson={lesson}/>}
                        {courseYouTubeEmbedUrl(lesson.video_url) && (
                          <div className="lesson-video">
                            <iframe
                              src={courseYouTubeEmbedUrl(lesson.video_url)}
                              title={lesson.title}
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                              allowFullScreen
                              loading="lazy"
                              className="lesson-video-player"
                            />
                          </div>
                        )}
                        {course.isEnrolled && lesson.delivery_type === 'zoom' && safeLessonLink(lesson.video_url) && (
                          <a className="lesson-access-link" href={safeLessonLink(lesson.video_url)} target="_blank" rel="noopener noreferrer">{t('courseMarketplace.details.joinZoom')}</a>
                        )}
                        {course.isEnrolled && lesson.delivery_type === 'telegram' && safeLessonLink(lesson.video_url) && (
                          <a className="lesson-access-link" href={safeLessonLink(lesson.video_url)} target="_blank" rel="noopener noreferrer">{t('courseMarketplace.details.openTelegram')}</a>
                        )}
                        {!course.isEnrolled && lesson.delivery_type && lesson.delivery_type !== 'youtube' && !lesson.is_preview && (
                          <p className="lesson-access-locked">{t('courseMarketplace.details.accessLocked')}</p>
                        )}
                        {(lesson.is_preview === true || lesson.is_preview === 1) && !course.isEnrolled && (
                          <div className="preview-notice">🎬 {t('courseMarketplace.details.preview')}</div>
                        )}
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <p>{t('courseMarketplace.details.comingSoon')}</p>
              )}
            </div>
          </div>

          <div className="course-sidebar">
            <div className="sidebar-card">
              {/* Course Media Gallery */}
              <div className="course-image-large" onClick={() => course.media?.length && setShowGallery(true)}>
                {primaryMedia ? (
  primaryMedia.media_type === 'video' ? (
    <video
      src={getImageUrl(primaryMedia.media_url)}
      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
    />
  ) : (
    <MarketplaceImage
      source={primaryMedia.media_url}
      alt={course.title}
      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
    />
  )
) : (
  <span style={{ fontSize: '3rem' }}></span>
)}
                {course.media?.length > 1 && <div className="gallery-badge">{t('courseMarketplace.mediaCount', { count: course.media.length })}</div>}
              </div>
              <div className="course-price-section">
                <span className="current-price">{Number(course.price || 0).toLocaleString(locale)} MAD</span>
                {course.old_price && <span className="old-price">{Number(course.old_price).toLocaleString(locale)} MAD</span>}
              </div>
              {course.isEnrolled ? (
                <div className="enrolled-badge">
                  <CheckBadgeIcon className="enrolled-icon" /><span>{t('courseMarketplace.details.enrolled')}</span>
                  <span>{t('courseMarketplace.details.enrolledHint')}</span>
                </div>
              ) : (
                <button className="enroll-btn" onClick={handleEnroll} disabled={enrolling}>{enrolling ? t('courseMarketplace.loading') : t('courseMarketplace.details.viewInstructions')}</button>
              )}
              {payment && !course.isEnrolled && (
                <section aria-label={t('courseMarketplace.details.transferInstructions')}>
                  <p>{t('courseMarketplace.details.transferTo', { amount: Number(payment.payment.amount || 0).toLocaleString(locale), holder: payment.instructions.account_holder, bank: payment.instructions.bank_name })}</p>
                  <p>RIB: {payment.instructions.rib}</p>
                  <p>{t('courseMarketplace.details.purchaseReference', { reference: payment.payment.reference })}</p>
                  <p>{t('courseMarketplace.details.manualVerification')}</p>
                  {['awaiting_payment', 'rejected'].includes(payment.payment.status) && <form onSubmit={submitTransfer}>
                    <label htmlFor="course-transfer-reference">{t('courseMarketplace.details.transferReference')}</label>
                    <input id="course-transfer-reference" value={transferReference} onChange={(event) => setTransferReference(event.target.value)} minLength={3} maxLength={256} required />
                    <button type="submit" disabled={enrolling}>{t('courseMarketplace.details.submitVerification')}</button>
                  </form>}
                  {payment.payment.status === 'submitted' && <p>{t('courseMarketplace.details.awaitingVerification')}</p>}
                </section>
              )}
              <div className="course-features">
                <div className="feature-item"><AcademicCapIcon className="feature-icon" /><span>{t('courseMarketplace.details.learnFromInstructor')}</span></div>
                <div className="feature-item"><PlayIcon className="feature-icon" /><span>{t('courseMarketplace.details.lessons', { count: course.lessons?.length || 0 })}</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>
      {showGallery && (
        <MediaGallery
          media={course.media.map(m => ({ 
            url: getImageUrl(m.media_url), 
            type: m.media_type 
          }))}
          onClose={() => setShowGallery(false)}
        />
      )}

      <style>{`
        .course-details { padding: 2rem 0; min-height: calc(100vh - 80px); }
        .course-grid { display: grid; grid-template-columns: 1fr 350px; gap: 2rem; }
        @media (max-width: 768px) { .course-grid { grid-template-columns: 1fr; } }
        .course-main h1 { font-size: 1.75rem; margin-bottom: 1rem; }
        .course-meta { display: flex; gap: 1.5rem; margin-bottom: 1.5rem; flex-wrap: wrap; }
        .course-rating, .course-students, .course-duration { display: flex; align-items: center; gap: 0.25rem; font-size: 0.875rem; color: #6b7280; }
        .star-icon { width: 1rem; height: 1rem; color: #f59e0b; fill: #f59e0b; }
        .meta-icon { width: 1rem; height: 1rem; }
        .instructor-info { display: flex; align-items: center; gap: 1rem; padding: 1rem; background: #f9fafb; border-radius: 1rem; margin-bottom: 2rem; }
        .instructor-avatar { width: 3rem; height: 3rem; background: #87CEEB; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 1.25rem; }
        .instructor-link { color: #1a1a1a; text-decoration: none; }
        .instructor-link:hover { color: #87CEEB; text-decoration: underline; }
        .what-you-learn { background: #f9fafb; border-radius: 1rem; padding: 1.5rem; margin-bottom: 2rem; }
        .learn-list { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
        @media (max-width: 640px) { .learn-list { grid-template-columns: 1fr; } }
        .learn-item { display: flex; align-items: center; gap: 0.5rem; font-size: 0.875rem; }
        .check-icon { width: 1rem; height: 1rem; color: #10b981; }
        .curriculum-section { border: 1px solid #e5e7eb; border-radius: 0.75rem; margin-bottom: 0.75rem; overflow: hidden; }
        .section-header { width: 100%; display: flex; justify-content: space-between; padding: 1rem; background: white; border: none; cursor: pointer; text-align: left; font-weight: 500; }
        .section-header:hover { background: #f9fafb; }
        .section-content { padding: 1rem; border-top: 1px solid #e5e7eb; background: #f9fafb; }
        .lesson-video { margin-top: 1rem; }
        .lesson-video-player { width: 100%; max-width: 100%; border-radius: 0.5rem; background: #1a1a1a; }
        .preview-notice { margin-top: 0.5rem; font-size: 0.75rem; color: #87CEEB; }
        .lesson-access-link { display:inline-flex; margin-top:1rem; padding:.65rem .9rem; border-radius:.55rem; background:#e8f6ff; color:#174563; font-weight:700; text-decoration:none; }
        .lesson-access-locked { margin-top:.75rem; color:#52677a; font-size:.875rem; }
        .sidebar-card { background: white; border-radius: 1rem; padding: 1.5rem; box-shadow: 0 1px 3px rgba(0,0,0,0.1); position: sticky; top: 100px; }
        .course-image-large { height: 150px; background: #f3f4f6; border-radius: 0.75rem; display: flex; align-items: center; justify-content: center; overflow: hidden; margin-bottom: 1rem; cursor: pointer; position: relative; }
        .gallery-badge { position: absolute; bottom: 0.5rem; right: 0.5rem; background: rgba(0,0,0,0.6); color: white; padding: 0.25rem 0.5rem; border-radius: 0.5rem; font-size: 0.7rem; }
        .course-price-section { margin-bottom: 1rem; }
        .current-price { font-size: 1.5rem; font-weight: bold; }
        .old-price { font-size: 0.875rem; color: #9ca3af; text-decoration: line-through; margin-left: 0.5rem; }
        .enroll-btn { width: 100%; padding: 0.75rem; background: #1a1a1a; color: white; border: none; border-radius: 2rem; cursor: pointer; font-weight: 600; margin-bottom: 1rem; }
        .enroll-btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .enrolled-badge { text-align: center; padding: 0.75rem; background: #d1fae5; border-radius: 0.75rem; margin-bottom: 1rem; }
        .enrolled-icon { width: 1.25rem; height: 1.25rem; color: #10b981; display: inline; margin-right: 0.5rem; }
        .continue-btn { display: block; margin-top: 0.5rem; color: #065f46; text-decoration: underline; }
        .course-features { border-top: 1px solid #e5e7eb; padding-top: 1rem; }
        .feature-item { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem; font-size: 0.75rem; color: #6b7280; }
        .feature-icon { width: 1rem; height: 1rem; }
      `}</style>
    </div>
  );
};

export default CourseDetailsPage;
